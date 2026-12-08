import { useEffect, useRef, useState } from 'react';
import { Popconfirm } from 'antd';
import { isAxiosError } from 'axios';
import { Music2, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useSocialMusic } from '@/hooks/api';
import { socialMusicApi } from '@/lib/services';
import { clock, type Soundtrack } from './reel';
import styles from './ReelCreator.module.css';

const included = [
  { id: 'olive-grove', title: 'Olive Grove · Soft keys', url: '/reel-music/olive-grove.mp3' },
  { id: 'terrace-light', title: 'Terrace Light · Upbeat', url: '/reel-music/terrace-light.mp3' },
];

function audioDuration(file: Blob, signal: AbortSignal) {
  const audio = new Audio();
  const url = URL.createObjectURL(file);
  return new Promise<number>((resolve, reject) => {
    audio.onloadedmetadata = () => resolve(audio.duration);
    audio.onerror = () => reject(new Error('Cannot read this track.'));
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    audio.preload = 'metadata';
    audio.src = url;
  }).finally(() => {
    audio.removeAttribute('src');
    URL.revokeObjectURL(url);
  });
}

export async function readTrack(villaid: string, id: string, signal: AbortSignal) {
  const starter = included.find(item => item.id === id);
  let file: Blob;
  if (starter) {
    const response = await fetch(starter.url, { signal });
    if (!response.ok) throw new Error('Track unavailable.');
    file = await response.blob();
  } else file = await socialMusicApi.audio(villaid, id, signal);
  signal.throwIfAborted();
  const duration = await audioDuration(file, signal);
  if (!Number.isFinite(duration) || duration < 1 || duration > 600) throw new Error('Invalid music duration.');
  return { file, duration, title: starter?.title };
}

function TrackPlayer({ track }: { track: Soundtrack }) {
  const player = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const audio = player.current!;
    const url = URL.createObjectURL(track.file);
    audio.src = url;
    return () => {
      audio.pause();
      audio.removeAttribute('src');
      URL.revokeObjectURL(url);
    };
  }, [track.file]);
  useEffect(() => { player.current!.volume = track.volume; }, [track.volume]);
  useEffect(() => { player.current!.currentTime = track.start; }, [track.start, track.file]);
  return <audio ref={player} controls aria-label="Listen to selected music"
    onPlay={e => {
      if (e.currentTarget.currentTime < track.start || e.currentTarget.currentTime >= track.end) {
        e.currentTarget.currentTime = track.start;
      }
    }}
    onTimeUpdate={e => {
      const audio = e.currentTarget;
      if (!audio.paused && audio.currentTime >= track.end) {
        audio.pause();
        audio.currentTime = track.start;
      }
    }} />;
}

export function ReelMusic({ villaid, track, onChange, duration, active, setLoading }: {
  villaid: string; track?: Soundtrack; onChange: (track?: Soundtrack) => void;
  duration: number; active: boolean; setLoading: (busy: boolean) => void;
}) {
  const { library, save, remove } = useSocialMusic(villaid);
  const [error, setError] = useState('');
  const [loading, setReading] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const busy = loading || save.isPending || remove.isPending;
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => { setLoading(busy); }, [busy, setLoading]);

  async function select(file?: File, id?: string) {
    setError('');
    onChange();
    if (!file && !id) return;
    if (file && (!file.size || file.size > 12 * 1024 * 1024 || !/\.(mp3|wav|m4a)$/i.test(file.name))) {
      setError('Choose an MP3, WAV or M4A up to 12 MB.');
      return;
    }
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(new Error('Music request timed out.')), 30000);
    pending.current = controller;
    setReading(true);
    try {
      const saved = id ? await readTrack(villaid, id, controller.signal) : undefined;
      const audio = file ?? saved!.file;
      const length = saved?.duration ?? await audioDuration(audio, controller.signal);
      if (!Number.isFinite(length) || length < 1 || length > 600) {
        setError('Choose a track between 1 second and 10 minutes long.');
        return;
      }
      const title = file ? file.name.replace(/\.[^.]+$/, '').slice(0, 100)
        : saved?.title ?? library.data?.find(item => item.id === id)?.title ?? 'Saved track';
      onChange({ file: audio, id, title, start: 0, end: length, duration: length, volume: 0.65, confirmed: !!id });
    } catch {
      setError('Could not play this track. Check the file or try another one.');
    } finally {
      window.clearTimeout(timeout);
      setReading(false);
    }
  }

  function saveTrack() {
    if (!track || busy || !track.confirmed) return;
    setError('');
    save.mutate({ title: track.title.trim(), audio: track.file, rightsconfirmed: track.confirmed }, {
      onSuccess: result => onChange({ ...track, id: result.id, title: result.title }),
      onError: failure => setError(isAxiosError(failure) && failure.response?.status === 400
        ? failure.response.data?.message : 'Could not save this track. You can still use the local file.'),
    });
  }

  return <fieldset className={styles.music} disabled={busy}>
    <legend><Music2 size={16} /> Music library</legend>
    <div className={styles.line}>
      <select aria-label="Soundtrack" value={track ? track.id ?? 'local' : ''}
        onChange={e => void select(undefined, e.target.value)}>
        <option value="">No music</option>
        {track && !track.id && <option value="local">Local · {track.title}</option>}
        <optgroup label="Included music">
          {included.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
        </optgroup>
        {!!library.data?.length && <optgroup label="Villa library">
          {library.data.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
        </optgroup>}
      </select>
      {track?.id && !included.some(item => item.id === track.id) && <Popconfirm title="Delete this track from the library?" okText="Delete" cancelText="Keep"
        description="Saved projects and templates using this track will need replacement music. Rendered videos keep their audio."
        onConfirm={() => remove.mutate(track.id!, {
          onSuccess: () => { setError(''); onChange(); },
          onError: () => setError('Could not delete the track. Refresh the library and try again.'),
        })}>
        <Button type="button" variant="outline" size="sm" aria-label="Delete selected track"><Trash2 size={15} /></Button>
      </Popconfirm>}
    </div>
    {library.isError && <small>Saved music is unavailable. <button type="button" onClick={() => library.refetch()}>Retry library</button></small>}
    {library.isLoading && <small>Loading saved music…</small>}
    <label className={styles.file}>Choose a soundtrack from your device
      <input type="file" accept=".mp3,.wav,.m4a" onChange={e => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (file) void select(file);
      }} />
    </label>
    <small>MP3, WAV or M4A up to 12 MB. Files stay on your device until you save them to the library.</small>
    {loading && <span role="status">Checking audio…</span>}
    {track && <>
      {!track.id && <>
        <label>Track title<input type="text" maxLength={100} value={track.title}
          onChange={e => onChange({ ...track, title: e.target.value })} /></label>
        <label className={styles.check}><input type="checkbox" checked={track.confirmed}
          onChange={e => onChange({ ...track, confirmed: e.target.checked })} />
          I have permission to use this music on the selected channels.</label>
        <Button type="button" size="sm" variant="outline" disabled={!track.confirmed || !track.title.trim()} onClick={saveTrack}>
          <Save size={15} /> {save.isPending ? 'Saving…' : 'Save to villa library'}
        </Button>
      </>}
      {active && <TrackPlayer track={track} />}
      <label>Start · {clock(track.start)}.{Math.floor(track.start * 10) % 10}
        <input type="range" min={0} max={Math.max(0, track.end - 1)} step={0.1} value={track.start}
          onChange={e => onChange({ ...track, start: Number(e.target.value) })} /></label>
      <label>End · {clock(track.end)}.{Math.floor(track.end * 10) % 10}
        <input type="range" min={track.start + 1} max={track.duration} step={0.1} value={track.end}
          onChange={e => onChange({ ...track, end: Number(e.target.value) })} /></label>
      <label>Volume · {Math.round(track.volume * 100)}%
        <input type="range" min={0} max={1} step={0.01} value={track.volume}
          onChange={e => onChange({ ...track, volume: Number(e.target.value) })} /></label>
      <small>{duration > track.end - track.start ? 'This clip repeats to fill the video.' : 'Music ends with the video.'} The finished audio fades in and out.</small>
    </>}
    {error && <p role="alert" className={styles.error}>{error}</p>}
  </fieldset>;
}
