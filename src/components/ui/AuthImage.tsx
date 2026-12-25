'use client';

import React, { useState } from 'react';
import { ImageIcon } from 'lucide-react';
import Image from 'next/image';
import { useImageCache } from '@/hooks/useImageCache';
import styles from './AuthImage.module.css';

interface AuthImageProps {
  url: string;
  alt: string;
  className?: string;
  fallback?: React.ReactNode;
  onLoad?: () => void;
  onError?: () => void;
}

export function AuthImage(props: AuthImageProps) {
  return <CachedImage key={props.url} {...props} />;
}

const CachedImage: React.FC<AuthImageProps> = ({
  url,
  alt,
  className,
  fallback = <ImageIcon className={styles.imageIcon} />,
  onLoad,
  onError,
}) => {
  const { imageUrl, isLoading } = useImageCache(url, { onError });
  const [hasError, setHasError] = useState(false);

  if (isLoading) {
    return (
      <div className={`${styles.div} ${className}`}>
        <div className={styles.div2}>
          <div className={styles.div3} />
        </div>
      </div>
    );
  }

  if (hasError || !imageUrl) {
    return <>{fallback}</>;
  }

  return (
    <Image
      unoptimized
      width={128}
      height={128}
      src={imageUrl}
      alt={alt}
      className={className}
      onLoad={onLoad}
      onError={() => {
        setHasError(true);
        onError?.();
      }}
    />
  );
};
