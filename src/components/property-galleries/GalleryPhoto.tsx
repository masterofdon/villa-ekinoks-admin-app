import { ImageIcon } from 'lucide-react';
import { AuthImage } from '@/components/ui/AuthImage';
import type { PropertyImage } from '@/types';

export function GalleryPhoto({ image, className }: { image: PropertyImage; className: string }) {
  const urls = new Set([image.resizedlargefile?.url, image.previewfile?.url, image.file?.url]);
  return Array.from(urls).filter(Boolean).reduceRight<React.ReactNode>(
    (fallback, url) => (
      <AuthImage key={url} url={url} alt={image.name} className={className} fallback={fallback} />
    ),
    <ImageIcon aria-label="Photo unavailable" />
  );
}
