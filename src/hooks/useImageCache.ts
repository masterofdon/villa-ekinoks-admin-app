import { useState, useEffect, useEffectEvent, useCallback } from 'react';
import { imageCacheApi } from '@/lib/services';

export interface UseImageCacheOptions {
  enabled?: boolean;
  onLoad?: () => void;
  onError?: (error: Error) => void;
}

export interface UseImageCacheReturn {
  imageUrl: string | null;
  isLoading: boolean;
  hasError: boolean;
  retry: () => void;
}

export function useImageCache(
  url: string | null | undefined,
  options: UseImageCacheOptions = {}
): UseImageCacheReturn {
  const { enabled = true, onLoad, onError } = options;
  
  const source = enabled && url ? url : null;
  const [result, setResult] = useState<{ source: string; imageUrl: string | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const notifyLoaded = useEffectEvent(() => onLoad?.());
  const notifyError = useEffectEvent((error: Error) => onError?.(error));

  const retry = useCallback(() => {
    setResult(null);
    setAttempt(previous => previous + 1);
  }, []);

  useEffect(() => {
    if (!source) return;
    let cancelled = false;

    async function load(requestUrl: string) {
      try {
        const imageUrl = await imageCacheApi.getCachedImageUrl(requestUrl);
        if (cancelled) return;
        if (!imageUrl) throw new Error('Failed to load image from cache');
        setResult({ source: requestUrl, imageUrl });
      } catch (error) {
        if (cancelled) return;
        setResult({ source: requestUrl, imageUrl: null });
        notifyError(error instanceof Error ? error : new Error('Unknown error'));
        return;
      }
      notifyLoaded();
    }

    void load(source);
    return () => { cancelled = true; };
  }, [source, attempt]);

  const current = result?.source === source ? result : null;
  return {
    imageUrl: current?.imageUrl ?? null,
    isLoading: source !== null && !current,
    hasError: current?.imageUrl === null,
    retry,
  };
}

export interface UseImagePreloadOptions {
  enabled?: boolean;
  onComplete?: () => void;
  onError?: (error: Error) => void;
}

export interface UseImagePreloadReturn {
  isPreloading: boolean;
  hasError: boolean;
  preload: (urls: string[]) => Promise<void>;
}

export function useImagePreload(
  options: UseImagePreloadOptions = {}
): UseImagePreloadReturn {
  const { enabled = true, onComplete, onError } = options;
  
  const [isPreloading, setIsPreloading] = useState(false);
  const [hasError, setHasError] = useState(false);

  const preload = useCallback(async (urls: string[]) => {
    if (!enabled || urls.length === 0) return;

    setIsPreloading(true);
    setHasError(false);

    try {
      await imageCacheApi.preloadImages(urls);
      setIsPreloading(false);
      onComplete?.();
    } catch (error) {
      const errorObj = error instanceof Error ? error : new Error('Preload failed');
      console.error('Failed to preload images:', errorObj);
      setHasError(true);
      setIsPreloading(false);
      onError?.(errorObj);
    }
  }, [enabled, onComplete, onError]);

  return {
    isPreloading,
    hasError,
    preload,
  };
}

// Hook for cache statistics monitoring
export interface UseCacheStatsReturn {
  stats: {
    memoryEntries: number;
    memorySizeMB: number;
    indexedDBEntries: number;
    indexedDBSizeMB: number;
  } | null;
  isLoading: boolean;
  refresh: () => Promise<void>;
}

export function useCacheStats(): UseCacheStatsReturn {
  const [stats, setStats] = useState<UseCacheStatsReturn['stats']>(null);

  useEffect(() => {
    let cancelled = false;
    imageCacheApi.getCacheStats().then(result => {
      if (!cancelled) setStats(result);
    });
    return () => { cancelled = true; };
  }, []);

  const refresh = useCallback(async () => {
    setStats(null);
    setStats(await imageCacheApi.getCacheStats());
  }, []);

  return { stats, isLoading: stats === null, refresh };
}
