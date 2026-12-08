import type { StudioKit, StudioSlide, StudioTimeline } from '@/types';
import logo from '../../../assets/logo/logo-wide-white.svg';

export type ReelSettings = StudioTimeline['settings'];
export const defaultKit: StudioKit = {
  logo: null, footer: 'villaekinoks.com', font: 'sans', accent: '#48532d', foreground: '#ffffff',
  background: '#1e281f', opacity: 100, showlogo: true, showfooter: true,
};
const fonts = { sans: 'Arial, sans-serif', serif: 'Georgia, serif', mono: 'monospace' };

export type Soundtrack = {
  file: Blob;
  title: string;
  id?: string;
  duration: number;
  start: number;
  end: number;
  volume: number;
  confirmed: boolean;
};

export type StoryOverlay = StudioSlide['overlay'];

export type ReelScene = {
  story: boolean;
  kit: StudioKit;
  overlays: StoryOverlay[];
  pictures: HTMLImageElement[];
  seconds: number[];
  settings: ReelSettings;
  mark?: HTMLImageElement;
};

export const width = 720;
export const height = 1280;
export const fps = 30;

export function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

export async function loadPicture(url?: string) {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.src = url ?? logo.src;
  await image.decode();
  return image;
}

function paintPhoto(ctx: CanvasRenderingContext2D, image: HTMLImageElement, progress: number,
  settings: ReelSettings, index: number, background: string) {
  const { naturalWidth: w, naturalHeight: h } = image;
  const t = index % 2 === 0 ? progress : 1 - progress;
  const zoom = settings.motion === 'zoom' ? (settings.fit ? 0.88 : 1) + t * 0.12
    : settings.motion === 'pan' ? (settings.fit ? 0.92 : 1.08) : 1;
  const scale = (settings.fit ? Math.min(width / w, height / h) : Math.max(width / w, height / h)) * zoom;
  const x = settings.motion === 'pan' ? 0.25 + t * 0.5 : 0.5;
  if (settings.fit) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(image, (width - w * scale) * x, (height - h * scale) / 2, w * scale, h * scale);
}

// Keep the overlay between the platform controls and the villa branding.
function drawOverlay(ctx: CanvasRenderingContext2D, overlay: StoryOverlay, kit: StudioKit) {
  const text = overlay.text.trim();
  if (!text) return;
  const lines: string[] = [];
  let size = 52;
  for (; size >= 24; size -= 2) {
    ctx.font = 'bold ' + size + 'px ' + fonts[kit.font];
    lines.length = 0;
    let line = '';
    for (const word of text.split(/\s+/u)) {
      const next = line ? line + ' ' + word : word;
      if (ctx.measureText(next).width <= 560) {
        line = next;
      } else {
        if (line) lines.push(line);
        line = word;
        // Split long hashtags and scripts without spaces instead of squeezing them into one line.
        if (ctx.measureText(word).width > 560) {
          line = '';
          for (const character of word) {
            if (ctx.measureText(line + character).width > 560) {
              lines.push(line);
              line = '';
            }
            line += character;
          }
        }
      }
    }
    lines.push(line);
    if (lines.length * size * 1.22 <= 300) break;
  }
  const step = Math.min(Math.max(size, 24) * 1.22, 300 / lines.length);
  const h = step * lines.length + 36;
  const w = Math.min(560, Math.max(...lines.map(line => ctx.measureText(line).width))) + 64;
  const y = overlay.position === 'top' ? 200 : overlay.position === 'middle' ? 555 - h / 2 : 854 - h;
  ctx.fillStyle = { dark: '#111915de', light: '#fff9ecf2', olive: '#48532df2', brand: kit.accent + 'f2' }[overlay.theme];
  ctx.beginPath();
  ctx.roundRect((width - w) / 2, y, w, h, 20);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = overlay.theme === 'brand' ? kit.foreground : overlay.theme === 'light' ? '#232b1c' : '#ffffff';
  lines.forEach((line, i) => ctx.fillText(line, width / 2, y + 18 + (i + 0.5) * step, 560));
}

export function photoAt(seconds: number[], time: number) {
  let index = 0;
  while (index < seconds.length - 1 && time >= seconds[index]) time -= seconds[index++];
  return { index, time };
}

// Scrubbing and MP4 encoding share the same clock, composition and transition boundaries.
export function drawFrame(ctx: CanvasRenderingContext2D, scene: ReelScene, time: number) {
  const { pictures, seconds, settings, mark, kit } = scene;
  const frame = photoAt(seconds, time);
  const i = frame.index;
  time = frame.time;
  ctx.save();
  ctx.scale(ctx.canvas.width / width, ctx.canvas.height / height);
  ctx.fillStyle = kit.background;
  ctx.fillRect(0, 0, width, height);
  const fade = settings.crossfade ? 0.5 : 0;
  if (i > 0 && time < fade) {
    paintPhoto(ctx, pictures[i - 1], 1, settings, i - 1, kit.background);
    ctx.globalAlpha = time / fade;
  }
  paintPhoto(ctx, pictures[i], Math.min(1, time / seconds[i]), settings, i, kit.background);
  ctx.globalAlpha = 1;
  if (settings.logo || settings.website) {
    const shadow = ctx.createLinearGradient(0, 790, 0, height);
    shadow.addColorStop(0, 'transparent');
    shadow.addColorStop(0.58, 'rgba(0,0,0,.55)');
    shadow.addColorStop(1, 'rgba(0,0,0,.72)');
    ctx.fillStyle = shadow;
    ctx.fillRect(0, 790, width, height - 790);
    if (settings.logo && mark) {
      const scale = Math.min(340 / mark.naturalWidth, 120 / mark.naturalHeight);
      const w = mark.naturalWidth * scale;
      const h = mark.naturalHeight * scale;
      ctx.globalAlpha = kit.opacity / 100;
      ctx.drawImage(mark, (width - w) / 2, (settings.website ? 948 : 984) - h / 2, w, h);
      ctx.globalAlpha = 1;
    }
    if (settings.website) {
      ctx.fillStyle = 'white';
      ctx.textAlign = 'center';
      ctx.font = '500 28px ' + fonts[kit.font];
      ctx.fillText(kit.footer, width / 2, 1042, 600);
    }
  }
  const overlay = scene.overlays?.[i];
  if (overlay) drawOverlay(ctx, overlay, kit);
  ctx.restore();
}

async function mixAudio(track: Soundtrack, duration: number, limit: number) {
  // AAC encoders can pad the final packet. Leave room under the format duration limit.
  const context = new OfflineAudioContext(2, Math.min(duration * 48000, limit * 48000 - 4096), 48000);
  const end = context.length / context.sampleRate;
  const source = context.createBufferSource();
  source.buffer = await context.decodeAudioData(await track.file.arrayBuffer());
  source.loop = true;
  source.loopStart = track.start;
  source.loopEnd = Math.min(track.end, source.buffer.duration);
  if (source.loopEnd <= source.loopStart) throw new Error('Choose a longer music clip.');
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, 0);
  gain.gain.linearRampToValueAtTime(track.volume, 0.25);
  gain.gain.setValueAtTime(track.volume, end - 0.75);
  gain.gain.linearRampToValueAtTime(0, end);
  source.connect(gain).connect(context.destination);
  source.start(0, track.start, end);
  return context.startRendering();
}

export async function renderReel(scene: ReelScene, track: Soundtrack | undefined, signal: AbortSignal,
  progress: (percent: number) => void) {
  const { Output, Mp4OutputFormat, BufferTarget, CanvasSource, AudioBufferSource, Quality, canEncodeAudio, canEncodeVideo } =
    await import('mediabunny');
  const duration = scene.seconds.reduce((sum, value) => sum + value, 0);
  const limit = scene.story ? 60 : 90;
  if (duration < 3 || duration > limit) throw new Error('Choose a total duration of 3 to ' + limit + ' seconds.');
  if (track && !track.confirmed) throw new Error('Confirm your music rights before rendering.');
  if (!await canEncodeVideo('avc', { width, height, frameRate: fps })) {
    throw new Error('H.264 encoding is unavailable. Open this page in Chrome on a Mac or PC, or upload an MP4.');
  }
  if (track && !await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000 })) {
    throw new Error('AAC encoding is unavailable. Try Chrome on a Mac or PC, or choose No music.');
  }
  signal.throwIfAborted();
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('This browser cannot create a video canvas.');
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  // Leave headroom below the existing 24 MiB upload limit for audio, metadata and variable-rate frames.
  const bitrate = Math.min(4_500_000, Math.floor(21 * 1024 * 1024 * 8 / duration) - 128_000);
  const video = new CanvasSource(canvas, { codec: 'avc', quality: new Quality({ bitrate }), keyFrameInterval: 2 });
  output.addVideoTrack(video, { frameRate: fps });
  const audio = track && new AudioBufferSource({ codec: 'aac', quality: new Quality({ bitrate: 128_000 }) });
  if (audio) output.addAudioTrack(audio);
  try {
    await output.start();
    if (track && audio) {
      const mixed = await mixAudio(track, duration, limit);
      signal.throwIfAborted();
      await audio.add(mixed);
      audio.close();
    }
    const frames = duration * fps;
    for (let frame = 0; frame < frames; frame++) {
      signal.throwIfAborted();
      drawFrame(ctx, scene, frame / fps);
      await video.add(frame / fps, 1 / fps);
      if (frame % 10 === 0) progress(Math.floor(frame / frames * 100));
    }
    video.close();
    await output.finalize();
    signal.throwIfAborted();
    const bytes = output.target.buffer;
    if (!bytes?.byteLength) throw new Error('The browser returned an empty video. Try again.');
    if (bytes.byteLength > 24 * 1024 * 1024) throw new Error('The video exceeds 24 MB. Shorten the video and render again.');
    return new File([bytes], scene.story ? 'villa-ekinoks-story.mp4' : 'villa-ekinoks-reel.mp4', { type: 'video/mp4' });
  } finally {
    if (output.state === 'started') await output.cancel();
  }
}
