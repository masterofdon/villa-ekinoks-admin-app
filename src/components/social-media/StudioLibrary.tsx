'use client';

import { useState } from 'react';
import { Modal, Popconfirm } from 'antd';
import { isAxiosError } from 'axios';
import { FolderOpen, LayoutTemplate, Palette, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { usePropertyGalleries, type useSocialStudio } from '@/hooks/api';
import type { PropertyImage, StudioBrand, StudioDesign, StudioKit, StudioSlide, StudioTimeline } from '@/types';
import { readTrack } from './ReelMusic';
import { defaultKit, type Soundtrack } from './reel';
import styles from './ReelCreator.module.css';

type Props = {
  villaid: string;
  type: StudioDesign['type'];
  studio: ReturnType<typeof useSocialStudio>;
  photos: PropertyImage[];
  timeline: StudioTimeline;
  track?: Soundtrack;
  kit: StudioKit;
  onKit: (kit: StudioKit, defaults: boolean) => void;
  onLoad: (photos: PropertyImage[], timeline: StudioTimeline, track?: Soundtrack) => void;
  onBusy: (busy: boolean) => void;
  disabled: boolean;
};

const starters = [
  { name: 'Golden hour', text: 'At sunset', motion: 'pan', seconds: 4, position: 'bottom', theme: 'brand' },
  { name: 'Room tour', text: 'Come inside', motion: 'zoom', seconds: 3, position: 'top', theme: 'light' },
  { name: 'Guest quote', text: 'Your guest quote here', motion: 'still', seconds: 6, position: 'middle', theme: 'dark' },
] as const;

async function prepareLogo(file: File) {
  if (file.size > 5 * 1024 * 1024 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a PNG, JPEG or WebP logo up to 5 MB.');
  }
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 680 / image.width, 240 / image.height);
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Cannot prepare this image.');
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const png = canvas.toDataURL('image/png');
    if (png.length > 400000) throw new Error('Choose a smaller logo or a simpler graphic.');
    return png;
  } finally {
    image.close();
  }
}

function failureMessage(error: unknown) {
  if (isAxiosError(error)) {
    return error.response?.status === 400 && error.response.data?.message
      ? String(error.response.data.message) : 'Could not complete the request. Refresh the library and try again.';
  }
  return error instanceof Error ? error.message : 'Could not open this design.';
}

export function StudioLibrary({ villaid, type, studio, photos, timeline, track, kit, onKit, onLoad, onBusy, disabled }: Props) {
  const { list, save, brand, remove } = studio;
  const galleries = usePropertyGalleries();
  const [dialog, context] = Modal.useModal();
  const [panel, setPanel] = useState<'Projects' | 'Templates' | 'Brand kit'>();
  const [active, setActive] = useState<StudioDesign>();
  const [names, setNames] = useState({ project: '', template: '' });
  const [previewingKit, setPreviewingKit] = useState(false);
  const [version, setVersion] = useState(list.data?.brand?.version);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const template = panel === 'Templates';
  const field = template ? 'template' : 'project';
  const name = names[field];
  const setName = (value: string) => setNames(previous => ({ ...previous, [field]: value }));
  const designs = list.data?.designs.filter(item => item.type === type && item.template === template) ?? [];
  const online = !!list.data && !list.isError;
  const localMusic = track && !track.id;

  async function run(action: () => Promise<void>) {
    setError('');
    setNotice('');
    onBusy(true);
    try { await action(); }
    catch (failure) { setError(failureMessage(failure)); }
    finally { onBusy(false); }
  }

  function switchPanel(next: typeof panel) {
    setPanel(next === panel ? undefined : next);
    setError('');
    setNotice('');
  }

  async function saveDesign(update: boolean) {
    const saved = await save.mutateAsync({
      id: update ? active?.id : undefined, version: update ? active?.version : undefined,
      type, template, name: name.trim(), timeline: {
        ...timeline, slides: timeline.slides.map(slide => template ? { ...slide, imageid: null } : slide),
      },
    });
    setActive(saved);
    setName(saved.name);
    setNotice((template ? 'Template saved' : 'Project saved') + ' · ' + saved.name);
  }

  async function confirmReplace(message: string) {
    return dialog.confirm({ title: 'Replace the current edit?', content: message + ' Saved projects and posts stay unchanged.',
      okText: 'Continue', cancelText: 'Keep editing', zIndex: 1200 });
  }

  async function load(item: StudioDesign) {
    const source = item.timeline;
    let images = photos;
    let slides: StudioSlide[] = [];
    let missing = 0;
    if (item.template) {
      slides = photos.map((photo, i) => {
        const slide = source.slides[Math.min(i, source.slides.length - 1)];
        return { ...slide, imageid: photo.id, overlay: i < source.slides.length ? slide.overlay : { ...slide.overlay, text: '' } };
      });
    } else {
      const result = await galleries.refetch({ throwOnError: true });
      const available = new Map(result.data?.galleries.flatMap(gallery => gallery.images)
        .filter(image => image.resizedlargefile?.url).map(image => [image.id, image]));
      slides = source.slides.filter(slide => slide.imageid && available.has(slide.imageid));
      images = slides.map(slide => available.get(slide.imageid!)!);
      missing = source.slides.length - slides.length;
      if (!images.length) throw new Error('All photos in this project are unavailable. The saved project is unchanged.');
    }
    let audio: Soundtrack | undefined;
    const clip = source.music;
    if (clip) {
      try {
        const loaded = await readTrack(villaid, clip.id, AbortSignal.timeout(30000));
        if (clip.end > loaded.duration + 0.1) throw new Error('Clip unavailable.');
        audio = { ...clip, ...loaded, title: loaded.title ?? 'Villa library track', confirmed: true };
      } catch {
        // Require an explicit decision before opening a silent replacement.
      }
    }
    const warnings = [missing ? missing + ' unavailable photo(s) will be omitted.' : '',
      clip && !audio ? 'The soundtrack could not be loaded. This edit will have no music.' : ''].filter(Boolean).join(' ');
    if ((photos.length || track || warnings) && !await confirmReplace(
      (item.template ? 'Apply the layout, text and music to the selected photos.' : 'Open “' + item.name + '” and discard unsaved timeline edits.') + ' ' + warnings)) return;
    onLoad(images, { ...source, slides }, audio);
    if (!previewingKit && version !== list.data?.brand?.version) applyBrand(list.data?.brand);
    setActive(warnings ? undefined : item);
    setName(warnings ? '' : item.name);
    setNotice(warnings || (item.template ? 'Applied ' : 'Opened ') + item.name);
  }

  async function applyStarter(preset: typeof starters[number]) {
    if (!await confirmReplace('Replace text, timing and motion on your selected photos? Your music stays in place.')) return;
    onLoad(photos, {
      ...timeline, settings: { ...timeline.settings, motion: preset.motion, crossfade: true, fit: preset.motion === 'still' },
      slides: timeline.slides.map((slide, i) => ({ ...slide, seconds: preset.seconds,
        overlay: { position: preset.position, theme: preset.theme, text: i === 0 ? preset.text : '' } })),
    }, track);
    setActive(undefined);
    setName('');
    setNotice('Applied ' + preset.name + '. Replace the sample text below.');
  }

  function applyBrand(saved?: StudioBrand | null) {
    setPreviewingKit(false);
    setVersion(saved?.version);
    onKit(saved?.kit ?? defaultKit, true);
  }

  function patch(changes: Partial<StudioKit>) {
    setNotice('');
    setPreviewingKit(true);
    onKit({ ...kit, ...changes }, false);
  }

  return <div className={styles.library}>
    {context}
    <div className={styles.tools} role="group" aria-label="Studio tools">
      {(['Projects', 'Templates', 'Brand kit'] as const).map((label, i) => {
        const Icon = [FolderOpen, LayoutTemplate, Palette][i];
        return <button type="button" key={label} aria-pressed={panel === label}
          onClick={() => switchPanel(label)}><Icon size={15} />{label}</button>;
      })}
    </div>
    {previewingKit && <small>Unsaved branding applies to this preview and export. Save the brand kit to reuse it.</small>}
    {online && version !== list.data?.brand?.version && <small>Brand kit updated elsewhere. Choose Use saved defaults to load it.</small>}
    {active && <small>{active.template ? 'Template' : 'Project'} · {active.name}</small>}
    {list.isError && <small>Saved designs and branding unavailable. <button type="button"
      onClick={() => void run(async () => {
        const result = await list.refetch({ throwOnError: true });
        if (result.data) applyBrand(result.data.brand);
      })}>Retry library</button></small>}
    {panel === 'Brand kit' ? <>
      <small>Preview changes here. Saving updates the villa defaults for future edits. Existing renders stay unchanged.</small>
      <label className={styles.file}>Watermark · {kit.logo ? 'Custom logo' : 'Villa Ekinoks logo'}
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void run(async () => patch({ logo: await prepareLogo(file) }));
        }} />
      </label>
      {kit.logo && <button type="button" onClick={() => patch({ logo: null })}>Use Villa Ekinoks logo</button>}
      <label>Watermark opacity · {kit.opacity}%
        <input type="range" min={10} max={100} value={kit.opacity} onChange={e => patch({ opacity: Number(e.target.value) })} />
      </label>
      <div className={styles.pair}>
        <label>Footer<input type="text" maxLength={60} value={kit.footer} onChange={e => patch({ footer: e.target.value })} /></label>
        <label>Typeface<select value={kit.font} onChange={e => patch({ font: e.target.value as StudioKit['font'] })}>
          <option value="sans">Sans serif</option><option value="serif">Serif</option><option value="mono">Monospace</option>
        </select></label>
      </div>
      <div className={styles.swatches}>
        {(['accent', 'foreground', 'background'] as const).map((key, index) => <label key={key}>
          {['Text box', 'Lettering', 'Fit backdrop'][index]}
          <input type="color" value={kit[key]} onChange={e => patch({ [key]: e.target.value })} />
        </label>)}
      </div>
      <div className={styles.sample} style={{ background: kit.accent, color: kit.foreground, fontFamily: kit.font === 'mono' ? 'monospace' : kit.font === 'sans' ? 'Arial, sans-serif' : 'Georgia, serif' }}>
        {kit.footer || 'Brand text'}
      </div>
      <div className={styles.line}>
        <label className={styles.check}><input type="checkbox" checked={kit.showlogo} onChange={e => patch({ showlogo: e.target.checked })} />Logo by default</label>
        <label className={styles.check}><input type="checkbox" checked={kit.showfooter} onChange={e => patch({ showfooter: e.target.checked })} />Footer by default</label>
      </div>
      <div className={styles.line}>
        <Button type="button" size="sm" disabled={!online || !kit.footer.trim()} onClick={() => void run(async () => {
          const saved = await brand.mutateAsync({ kit: { ...kit, footer: kit.footer.trim() }, version });
          applyBrand(saved);
          setNotice('Villa brand kit saved.');
        })}>Save brand kit</Button>
        <Button type="button" size="sm" variant="outline" onClick={() => {
          applyBrand(list.data?.brand); setNotice('Defaults applied.'); setError('');
        }}>{online ? 'Use saved defaults' : 'Reset preview'}</Button>
      </div>
    </> : panel && <>
      {template && <>
        <small>Choose photos below, then apply a layout. Extra photos use the last layout with blank text.</small>
        <div className={styles.presets}>{starters.map(preset => <button key={preset.name} type="button"
          disabled={!photos.length || disabled} onClick={() => void run(() => applyStarter(preset))}>
          <strong>{preset.name}</strong><span>{preset.motion} · {preset.seconds}s</span>
        </button>)}</div>
      </>}
      <small>{template ? 'Save layouts, text and music without photos.' : 'Save your photo order, text, timing, motion and music. Open a project to edit it later.'} Reopening uses the current villa brand kit.</small>
      <label>{template ? 'Template name' : 'Project name'}
        <input type="text" maxLength={100} value={name} onChange={e => setName(e.target.value)} />
      </label>
      {localMusic && <small>Save this track to the villa music library or remove it before saving a design.</small>}
      <fieldset className={styles.line} disabled={!online || disabled || !photos.length || !name.trim() || !!localMusic}>
        {active?.template === template && <Button type="button" size="sm" onClick={() => void run(() => saveDesign(true))}>
          Update {template ? 'template' : 'project'}
        </Button>}
        <Button size="sm" type="button" variant="outline" onClick={() => void run(() => saveDesign(false))}>
          <Save size={14} />{active?.template === template ? 'Save a copy' : template ? 'Save as template' : 'Save project'}
        </Button>
      </fieldset>
      {online && <div className={styles.saved}>
        {!designs.length && <small>No saved {type === 'STORY' ? 'Story' : 'Reel'} {panel.toLowerCase()} yet.</small>}
        {designs.map(item => <div key={item.id} className={styles.line}>
          <div><strong>{item.name}</strong><small>{item.timeline.slides.length} slides · {item.timeline.slides.reduce((sum, slide) => sum + slide.seconds, 0)}s{item.timeline.music && ' · Music'}</small></div>
          <Button type="button" size="sm" variant="outline" disabled={disabled || (template && !photos.length)}
            onClick={() => void run(() => load(item))}>{template ? 'Apply' : 'Open'}</Button>
          <Popconfirm title={'Delete “' + item.name + '”?'} description="Rendered posts and gallery photos stay unchanged."
            okText="Delete" cancelText="Keep" onConfirm={() => run(async () => {
              await remove.mutateAsync(item);
              if (active?.id === item.id) setActive(undefined);
              setNotice('Deleted ' + item.name);
            })}>
            <Button type="button" variant="outline" size="sm" aria-label={'Delete ' + item.name}><Trash2 size={14} /></Button>
          </Popconfirm>
        </div>)}
      </div>}
    </>}
    {notice && <small role="status">{notice}</small>}
    {error && <p role="alert" className={styles.error}>{error}</p>}
  </div>;
}
