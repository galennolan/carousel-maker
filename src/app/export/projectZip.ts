import JSZip from 'jszip';
import { generateId, slugify } from '@/lib/utils';
import {
  collectBlockAssetIds,
  extractAssetId,
  importRawBlobAsset,
  remapBlockAssetRefs,
  toAssetRef,
} from '@/storage/assetManager';
import { getAsset, saveProject } from '@/storage/db';
import type { BrandConfig, ProjectRecord } from '@/types/studio';

interface AssetManifestEntry {
  id: string;
  name: string;
  mimeType: string;
  filename: string;
}

function extensionFromMime(mime: string): string {
  if (mime.includes('png')) return 'png';
  if (mime.includes('webp')) return 'webp';
  if (mime.includes('svg')) return 'svg';
  return 'jpg';
}

export async function exportProjectZip(
  project: ProjectRecord,
  brand: BrandConfig
): Promise<string> {
  const zip = new JSZip();
  const assetIds = new Set<string>();

  for (const slide of project.slides) {
    const bgId = extractAssetId(slide.backgroundOverride?.imageAssetRef);
    if (bgId) assetIds.add(bgId);
    for (const val of Object.values(slide.values)) {
      const id = extractAssetId(val);
      if (id) assetIds.add(id);
    }
    collectBlockAssetIds(slide.blocks, assetIds);
  }

  const assetsFolder = zip.folder('assets');
  const manifest: AssetManifestEntry[] = [];

  for (const id of assetIds) {
    const record = await getAsset(id);
    if (record?.blob && assetsFolder) {
      const ext = extensionFromMime(record.mimeType);
      const filename = `${record.id}.${ext}`;
      assetsFolder.file(filename, record.blob);
      manifest.push({
        id: record.id,
        name: record.name,
        mimeType: record.mimeType,
        filename,
      });
    }
  }

  zip.file(
    'project.json',
    JSON.stringify(
      {
        schemaVersion: '1.1',
        exportedAt: Date.now(),
        project,
        brandSnapshot: {
          institutionName: brand.institutionName,
          shortName: brand.shortName,
          website: brand.website,
          instagram: brand.instagram,
        },
        assets: manifest,
      },
      null,
      2
    )
  );

  const blob = await zip.generateAsync({ type: 'blob' });
  const filename = `${slugify(project.title)}-project.zip`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);

  return filename;
}

export async function importProjectZip(file: File): Promise<ProjectRecord> {
  const zip = await JSZip.loadAsync(file);
  const projectFile = zip.file('project.json');
  if (!projectFile) {
    throw new Error('File ZIP tidak valid: project.json tidak ditemukan.');
  }

  const parsed = JSON.parse(await projectFile.async('string')) as {
    project?: ProjectRecord;
    assets?: AssetManifestEntry[];
  };

  if (!parsed.project || !Array.isArray(parsed.project.slides)) {
    throw new Error('Format project.json tidak valid.');
  }

  // Import referenced assets with fresh IDs to avoid collisions
  const idMap = new Map<string, string>();
  const manifest = parsed.assets ?? [];

  for (const entry of manifest) {
    const assetEntry = zip.file(`assets/${entry.filename}`);
    if (assetEntry) {
      const rawBuffer = await assetEntry.async('arraybuffer');
      const blob = new Blob([rawBuffer], { type: entry.mimeType || 'image/jpeg' });
      const newAssetId = generateId('asset');
      await importRawBlobAsset(newAssetId, entry.name, blob);
      idMap.set(entry.id, newAssetId);
    }
  }

  const remappedSlides = parsed.project.slides.map((slide) => {
    const nextValues: Record<string, string> = {};
    for (const [k, v] of Object.entries(slide.values)) {
      const oldAssetId = extractAssetId(v);
      if (oldAssetId && idMap.has(oldAssetId)) {
        nextValues[k] = toAssetRef(idMap.get(oldAssetId)!);
      } else {
        nextValues[k] = v;
      }
    }
    const oldBgId = extractAssetId(slide.backgroundOverride?.imageAssetRef);
    const nextBgOverride =
      oldBgId && idMap.has(oldBgId) && slide.backgroundOverride
        ? { ...slide.backgroundOverride, imageAssetRef: toAssetRef(idMap.get(oldBgId)!) }
        : slide.backgroundOverride;

    return {
      ...slide,
      id: generateId('slide'),
      values: nextValues,
      backgroundOverride: nextBgOverride,
      blocks: remapBlockAssetRefs(slide.blocks, idMap),
    };
  });

  const now = Date.now();
  const importedProject: ProjectRecord = {
    ...parsed.project,
    id: generateId('proj'),
    title: `${parsed.project.title} (Import)`,
    slides: remappedSlides,
    createdAt: now,
    updatedAt: now,
    autosaveState: 'saved',
  };

  return saveProject(importedProject);
}
