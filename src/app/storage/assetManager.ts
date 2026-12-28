import { generateId } from '@/lib/utils';
import { getAsset, saveAsset } from '@/storage/db';
import type { AssetRecord, SlideBlock } from '@/types/studio';

const MAX_CACHE_ENTRIES = 36;
const THUMBNAIL_MAX_DIM = 540;

interface CacheEntry {
  url: string;
  lastUsed: number;
}

/**
 * Bounded LRU Object URL cache to prevent memory leaks on 8 GB RAM machines.
 * Automatically revokes least-recently-used Object URLs when exceeding cap.
 */
class AssetUrlCache {
  private map = new Map<string, CacheEntry>();

  get(key: string): string | null {
    const entry = this.map.get(key);
    if (!entry) return null;
    entry.lastUsed = Date.now();
    return entry.url;
  }

  set(key: string, blob: Blob): string {
    const existing = this.map.get(key);
    if (existing) {
      existing.lastUsed = Date.now();
      return existing.url;
    }

    if (this.map.size >= MAX_CACHE_ENTRIES) {
      this.evictOldest();
    }

    const url = URL.createObjectURL(blob);
    this.map.set(key, { url, lastUsed: Date.now() });
    return url;
  }

  revoke(key: string): void {
    const entry = this.map.get(key);
    if (entry) {
      URL.revokeObjectURL(entry.url);
      this.map.delete(key);
    }
  }

  revokeAll(): void {
    for (const entry of this.map.values()) {
      URL.revokeObjectURL(entry.url);
    }
    this.map.clear();
  }

  private evictOldest(): void {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;
    for (const [key, entry] of this.map.entries()) {
      if (entry.lastUsed < oldestTime) {
        oldestTime = entry.lastUsed;
        oldestKey = key;
      }
    }
    if (oldestKey) {
      this.revoke(oldestKey);
    }
  }
}

export const assetUrlCache = new AssetUrlCache();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    assetUrlCache.revokeAll();
  });
}

function loadImageDimensions(blob: Blob): Promise<{ img: HTMLImageElement; tempUrl: string }> {
  return new Promise((resolve, reject) => {
    const tempUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => resolve({ img, tempUrl });
    img.onerror = () => {
      URL.revokeObjectURL(tempUrl);
      reject(new Error('File gambar tidak dapat dibaca.'));
    };
    img.src = tempUrl;
  });
}

async function generateThumbnailBlob(
  img: HTMLImageElement,
  mimeType: string
): Promise<Blob> {
  const scale = Math.min(1, THUMBNAIL_MAX_DIM / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D tidak tersedia');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  const targetType = mimeType === 'image/png' ? 'image/png' : 'image/jpeg';
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Gagal membuat thumbnail gambar.'));
      },
      targetType,
      0.82
    );
  });
}

/**
 * Stores an uploaded image File into IndexedDB as:
 * 1) Original full-res Blob (for high-accuracy PNG/JPG export)
 * 2) Lightweight downscaled thumbnail Blob (for smooth low-RAM preview)
 */
export async function importImageAsset(file: File): Promise<AssetRecord> {
  const { img, tempUrl } = await loadImageDimensions(file);
  try {
    const thumbnailBlob = await generateThumbnailBlob(img, file.type || 'image/jpeg');
    const record: AssetRecord = {
      id: generateId('asset'),
      name: file.name,
      mimeType: file.type || 'image/jpeg',
      size: file.size,
      width: img.naturalWidth,
      height: img.naturalHeight,
      blob: file,
      thumbnailBlob,
      createdAt: Date.now(),
    };
    await saveAsset(record);
    return record;
  } finally {
    URL.revokeObjectURL(tempUrl);
  }
}

/**
 * Stores an uploaded local audio file (MP3, WAV, M4A, OGG) directly into IndexedDB
 * for zero-server browser preview & video render muxing.
 */
export async function importAudioAsset(file: File): Promise<AssetRecord> {
  const record: AssetRecord = {
    id: generateId('asset'),
    name: file.name,
    mimeType: file.type || 'audio/mpeg',
    size: file.size,
    width: 0,
    height: 0,
    blob: file,
    thumbnailBlob: file,
    createdAt: Date.now(),
  };
  await saveAsset(record);
  return record;
}

export async function importRawBlobAsset(
  id: string,
  name: string,
  blob: Blob
): Promise<AssetRecord> {
  const { img, tempUrl } = await loadImageDimensions(blob);
  try {
    const thumbnailBlob = await generateThumbnailBlob(img, blob.type || 'image/jpeg');
    const record: AssetRecord = {
      id,
      name,
      mimeType: blob.type || 'image/jpeg',
      size: blob.size,
      width: img.naturalWidth,
      height: img.naturalHeight,
      blob,
      thumbnailBlob,
      createdAt: Date.now(),
    };
    await saveAsset(record);
    return record;
  } finally {
    URL.revokeObjectURL(tempUrl);
  }
}

export function extractAssetId(value?: string | null): string | null {
  if (!value) return null;
  if (value.startsWith('asset:')) return value.slice(6);
  return null;
}

export function toAssetRef(assetId: string): string {
  return `asset:${assetId}`;
}

/**
 * Recursively collects every IndexedDB asset ID referenced by dynamic blocks
 * (including image & png-cutout blocks nested inside columns).
 */
export function collectBlockAssetIds(
  blocks: SlideBlock[] | undefined,
  out: Set<string>
): void {
  if (!blocks) return;
  for (const b of blocks) {
    if (b.type === 'image' || b.type === 'png-cutout') {
      const id = extractAssetId(b.assetRef);
      if (id) out.add(id);
    } else if (b.type === 'columns') {
      collectBlockAssetIds(b.left, out);
      collectBlockAssetIds(b.right, out);
    }
  }
}

/**
 * Recursively remaps asset references inside dynamic blocks when importing a ZIP project.
 */
export function remapBlockAssetRefs(
  blocks: SlideBlock[] | undefined,
  idMap: Map<string, string>
): SlideBlock[] | undefined {
  if (!blocks) return undefined;
  return blocks.map((b) => {
    if (b.type === 'image' || b.type === 'png-cutout') {
      const oldId = extractAssetId(b.assetRef);
      if (oldId && idMap.has(oldId)) {
        return { ...b, assetRef: toAssetRef(idMap.get(oldId)!) };
      }
      return b;
    }
    if (b.type === 'columns') {
      return {
        ...b,
        left: remapBlockAssetRefs(b.left, idMap) as typeof b.left,
        right: remapBlockAssetRefs(b.right, idMap) as typeof b.right,
      };
    }
    return b;
  });
}

/**
 * Resolves an asset ID into an Object URL.
 * Use `quality = 'thumbnail'` in editor preview & slide list (hemat RAM),
 * and `quality = 'original'` ONLY during single-slide export.
 */
export async function resolveAssetUrl(
  assetId: string,
  quality: 'thumbnail' | 'original' = 'thumbnail'
): Promise<string | null> {
  const cacheKey = `${assetId}:${quality}`;
  const cached = assetUrlCache.get(cacheKey);
  if (cached) return cached;

  const asset = await getAsset(assetId);
  if (!asset) return null;

  const blob = quality === 'original' ? asset.blob : asset.thumbnailBlob ?? asset.blob;
  return assetUrlCache.set(cacheKey, blob);
}
