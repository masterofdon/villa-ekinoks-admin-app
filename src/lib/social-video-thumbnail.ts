// Read one local frame only when the owner saves a file or approves a post.
export function videoThumbnail(file: File): Promise<string | undefined> {
  return new Promise(resolve => {
    const video = document.createElement('video');
    const url = URL.createObjectURL(file);
    const timer = window.setTimeout(() => finish(), 2500);
    function finish(image?: string) {
      window.clearTimeout(timer);
      video.onloadeddata = video.onerror = null;
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
      resolve(image);
    }
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.onerror = () => finish();
    video.onloadeddata = () => {
      try {
        const canvas = document.createElement('canvas');
        const size = Math.min(video.videoWidth, video.videoHeight);
        canvas.width = canvas.height = 128;
        const context = canvas.getContext('2d');
        if (!context || !size) return finish();
        context.drawImage(video, (video.videoWidth - size) / 2, (video.videoHeight - size) / 2, size, size, 0, 0, 128, 128);
        const jpeg = canvas.toDataURL('image/jpeg', 0.7);
        finish(jpeg.length <= 16384 ? jpeg : undefined);
      } catch {
        finish();
      }
    };
    video.src = url;
  });
}
