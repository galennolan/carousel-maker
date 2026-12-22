import { useEffect, useState } from 'react';
import { extractAssetId, resolveAssetUrl } from '@/storage/assetManager';

export function useAssetUrl(
  refOrAssetId: string | null | undefined,
  quality: 'thumbnail' | 'original' = 'thumbnail',
  directOverrides?: Record<string, string>
): string | null {
  const assetId = refOrAssetId
    ? extractAssetId(refOrAssetId) ?? (refOrAssetId.startsWith('asset_') ? refOrAssetId : null)
    : null;

  const overrideUrl = assetId && directOverrides ? directOverrides[assetId] : undefined;
  const [url, setUrl] = useState<string | null>(overrideUrl ?? null);

  useEffect(() => {
    if (overrideUrl) {
      setUrl(overrideUrl);
      return;
    }
    if (!assetId) {
      setUrl(null);
      return;
    }

    let cancelled = false;
    resolveAssetUrl(assetId, quality).then((resolved) => {
      if (!cancelled) {
        setUrl(resolved);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [assetId, quality, overrideUrl]);

  return overrideUrl ?? url;
}
